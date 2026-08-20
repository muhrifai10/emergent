import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { useLang } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { ArrowRight, FileText, Bot, Layers } from "lucide-react";

const t = {
  id: {
    badge: "Platform AI untuk PRD & Prompt Agent",
    l1: "Build Better Products.",
    l2a: "Start With",
    l2b: "Better PRDs.",
    sub: "Ubah ide produk menjadi PRD lengkap 42 bagian dan prompt implementasi siap pakai untuk AI Coding Agent — dengan workflow ketat Frontend → Backend → Integration.",
    cta: "Buat PRD Pertama Anda",
    cta2: "Lihat Cara Kerja",
    p1: "PRD 42 Bagian", p1s: "Vision → Schema → API → Roadmap",
    p2: "Agent Prompt", p2s: "Claude Code · Cursor · Codex",
    p3: "3 Phase Ketat", p3s: "Frontend → Backend → Integration",
  },
  en: {
    badge: "AI Platform for PRDs & Agent Prompts",
    l1: "Build Better Products.",
    l2a: "Start With",
    l2b: "Better PRDs.",
    sub: "Turn product ideas into complete 42-section PRDs and ready-to-use implementation prompts for AI Coding Agents — with a strict Frontend → Backend → Integration workflow.",
    cta: "Create Your First PRD",
    cta2: "See How It Works",
    p1: "42-Section PRD", p1s: "Vision → Schema → API → Roadmap",
    p2: "Agent Prompt", p2s: "Claude Code · Cursor · Codex",
    p3: "3 Strict Phases", p3s: "Frontend → Backend → Integration",
  },
};

const reveal = {
  hidden: { y: "115%" },
  show: (i) => ({ y: 0, transition: { duration: 1, delay: 0.2 + i * 0.15, ease: [0.22, 1, 0.36, 1] } }),
};

const pipelineTone = {
  emerald: "text-emerald-400",
  violet: "text-violet-400",
  indigo: "text-indigo-400",
};

export default function Hero() {
  const { lang } = useLang();
  const { user, login } = useAuth();
  const c = t[lang];
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yGrid = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const yPanel = useTransform(scrollYProgress, [0, 1], [0, -70]);

  const pipeline = [
    { id: "prd", icon: FileText, h: c.p1, s: c.p1s, tone: "indigo" },
    { id: "prompt", icon: Bot, h: c.p2, s: c.p2s, tone: "violet" },
    { id: "phases", icon: Layers, h: c.p3, s: c.p3s, tone: "emerald" },
  ];

  return (
    <section id="top" ref={ref} className="relative min-h-screen flex flex-col justify-center overflow-hidden pt-32 pb-16">
      <motion.div style={{ y: yGrid }} className="absolute inset-0 hero-grid" />
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[500px] glow-indigo rounded-full" />
      <div className="absolute top-1/3 -left-40 w-[420px] h-[420px] glow-indigo rounded-full opacity-60" />

      <div className="max-w-6xl mx-auto px-6 w-full text-center relative z-10">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 text-xs font-medium text-indigo-300 border border-indigo-500/30 bg-indigo-500/10 rounded-full px-4 py-1.5 mb-10">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 pulse-dot" />
          {c.badge}
        </motion.div>

        <h1 className="font-display font-extrabold text-[2.6rem] sm:text-6xl lg:text-[5rem] leading-[1.04] tracking-tighter">
          <span className="block overflow-hidden pb-1">
            <motion.span custom={0} variants={reveal} initial="hidden" animate="show" className="block text-white">
              {c.l1}
            </motion.span>
          </span>
          <span className="block overflow-hidden pb-2">
            <motion.span custom={1} variants={reveal} initial="hidden" animate="show" className="block">
              <span className="text-zinc-500">{c.l2a}</span>{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-indigo-300">{c.l2b}</span>
            </motion.span>
          </span>
        </h1>

        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.75 }}
          className="mt-7 text-zinc-400 text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
          {c.sub}
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.9 }}
          className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <button onClick={user ? () => (window.location.href = "/dashboard") : login}
            className="btn-primary group px-8 py-4 rounded-full font-semibold text-sm flex items-center gap-2" data-testid="hero-cta-btn">
            {c.cta}
            <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
          </button>
          <a href="#manifesto" className="btn-ghost px-8 py-4 rounded-full font-medium text-sm text-zinc-300" data-testid="hero-secondary-btn">
            {c.cta2}
          </a>
        </motion.div>

        <motion.div style={{ y: yPanel }} className="mt-20">
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="glass rounded-2xl p-2 shadow-2xl shadow-indigo-950/50 max-w-4xl mx-auto">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/5">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
              <span className="ml-3 font-mono text-[10px] text-zinc-600">prd-creativeai — pipeline</span>
            </div>
            <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/5">
              {pipeline.map((p, i) => (
                <div key={p.id} className="p-6 text-left relative">
                  <span className="absolute top-4 right-4 font-mono text-[10px] text-zinc-700">0{i + 1}</span>
                  <p.icon size={17} className={pipelineTone[p.tone]} />
                  <p className="font-display font-semibold text-sm mt-3.5">{p.h}</p>
                  <p className="font-mono text-[10.5px] text-zinc-500 mt-1.5">{p.s}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
