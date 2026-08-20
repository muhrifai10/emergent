import Marquee from "react-fast-marquee";

const items = ["IDEA", "PRD", "AGENT PROMPT", "FRONTEND", "BACKEND", "INTEGRATION"];

export default function MarqueeRibbon() {
  return (
    <div className="border-y border-white/10 py-6 bg-[#0D0D0F]" data-testid="marquee-ribbon">
      <Marquee speed={32} gradient={false} autoFill>
        {items.map((item) => (
          <span key={item} className="flex items-center">
            <span className="font-display text-2xl md:text-3xl font-light tracking-[0.25em] text-zinc-600 mx-8">{item}</span>
            <span className="text-indigo-500 text-xl">→</span>
          </span>
        ))}
      </Marquee>
    </div>
  );
}
