import { X, ArrowUpRight, Sparkles } from 'lucide-react';
import type { PlanetConfig } from '../data/portfolio';

interface PlanetDrawerProps {
  planet: PlanetConfig | null;
  onClose: () => void;
}

export function PlanetDrawer({ planet, onClose }: PlanetDrawerProps) {
  if (!planet) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-end bg-black/70 backdrop-blur-md transition-opacity"
      onClick={onClose}
    >
      <aside
        className="relative h-full w-full max-w-xl bg-[#07080C]/95 border-l border-white/15 p-6 sm:p-10 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2.5 font-mono-hud text-xs tracking-[0.22em] text-[#71717A]">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: planet.color, boxShadow: `0 0 12px ${planet.color}` }}
              />
              PLANET {planet.index} · {planet.subtitle.toUpperCase()}
            </div>
            <h2 className="mt-2 font-sans-ui text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F4F6]">
              {planet.name}
            </h2>
            <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">{planet.tagline}</p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close planet preview"
            className="rounded-full border border-white/15 p-2 text-white/70 hover:text-white hover:border-white/40 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div className="font-mono-hud text-[11px] tracking-[0.2em] text-[#71717A]">
            FEATURED DATA INSIDE THIS WORLD
          </div>

          {planet.featuredItems.map((item) => (
            <div
              key={item.title}
              className="obsidian-glass rounded-xl p-4 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-hud text-[10px] tracking-[0.18em]" style={{ color: planet.color }}>
                  {item.meta}
                </span>
                {item.link && (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono-hud text-[10px] text-white/70 hover:text-white"
                  >
                    OPEN <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-[#F4F4F6]">{item.title}</h3>
              <p className="mt-1 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 font-mono-hud text-[11px] tracking-[0.18em] text-white/80">
            <Sparkles className="h-3.5 w-3.5" style={{ color: planet.color }} />
            PHASE 2 DEEP-DIVE ROUTE READY
          </div>
          <ul className="mt-3 space-y-2 text-xs text-[#A1A1AA]">
            {planet.phase2Highlights.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-white/50" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
