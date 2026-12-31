import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { GALAXIES, type GalaxyConfig, type GalaxyId } from '../data/portfolio';
import type { HoverTarget } from '../webgl/BigBangEngine';

interface GalaxyExplorerProps {
  galaxy: GalaxyConfig;
  selectedSystemId: string | null;
  selectedPlanetId: string | null;
  onSelectSystem: (systemId: string) => void;
  onExitSystem: () => void;
  onSelectPlanet: (planetId: string) => void;
  onSwitchGalaxy: (galaxyId: GalaxyId) => void;
  onClose: () => void;
  onHoverTarget?: (target: HoverTarget) => void;
}

export function GalaxyExplorer({
  galaxy,
  selectedSystemId,
  selectedPlanetId,
  onSelectSystem,
  onExitSystem,
  onSelectPlanet,
  onSwitchGalaxy,
  onClose,
  onHoverTarget,
}: GalaxyExplorerProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeSystem = selectedSystemId
    ? galaxy.solarSystems.find((s) => s.id === selectedSystemId) ?? galaxy.solarSystems[0]
    : null;

  const activePlanet = activeSystem
    ? activeSystem.planets.find((p) => p.id === selectedPlanetId) ?? activeSystem.planets[0]
    : null;

  const currentGalaxyIdx = GALAXIES.findIndex((g) => g.id === galaxy.id);
  const nextGalaxy = GALAXIES[(currentGalaxyIdx + 1) % GALAXIES.length];

  const currentSysIdx = activeSystem
    ? galaxy.solarSystems.findIndex((s) => s.id === activeSystem.id)
    : -1;
  const nextSystem =
    activeSystem && galaxy.solarSystems.length > 0
      ? galaxy.solarSystems[(currentSysIdx + 1) % galaxy.solarSystems.length]
      : null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-3 sm:p-5 overflow-hidden">
      {/* Top Single-Row Hairline Telemetry Breadcrumb */}
      <div className="pointer-events-auto mx-auto w-full max-w-6xl">
        <div className="border border-white/15 bg-[#020208]/75 backdrop-blur-md px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 font-mono-hud text-[10px] sm:text-[11px] tracking-[0.15em]">
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-white/75 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" /> UNIVERSE
            </button>
            <span className="text-white/25">/</span>
            <button
              onClick={onExitSystem}
              className={`transition-colors cursor-pointer ${
                activeSystem ? 'hover:underline' : 'font-semibold'
              }`}
              style={{ color: galaxy.color }}
            >
              {galaxy.index} · {galaxy.name}
            </button>

            {activeSystem ? (
              <>
                <span className="text-white/25">/</span>
                <span style={{ color: activeSystem.color }} className="font-semibold">
                  {activeSystem.index} · {activeSystem.name}
                </span>
                {activePlanet && (
                  <>
                    <span className="text-white/25 hidden sm:inline">/</span>
                    <span className="text-white font-semibold hidden sm:inline">{activePlanet.name}</span>
                  </>
                )}
              </>
            ) : (
              <>
                <span className="text-white/25">/</span>
                <span className="text-white/85">{galaxy.solarSystems.length} SOLAR SYSTEMS</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeSystem ? (
              <>
                {galaxy.solarSystems.map((sys) => (
                  <button
                    key={sys.id}
                    onClick={() => onSelectSystem(sys.id)}
                    className={`hidden md:inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.14em] transition-colors cursor-pointer ${
                      sys.id === activeSystem.id
                        ? 'border-white bg-white text-[#020208] font-semibold'
                        : 'border-white/15 text-white/70 hover:text-white hover:border-white/40'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: sys.color }}
                    />
                    {sys.name}
                  </button>
                ))}
                {nextSystem && (
                  <button
                    onClick={() => onSelectSystem(nextSystem.id)}
                    className="inline-flex items-center gap-1 border border-white/20 px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.14em] text-white/90 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    NEXT: {nextSystem.name} <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </>
            ) : (
              <>
                {GALAXIES.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onSwitchGalaxy(g.id)}
                    className={`hidden md:inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.14em] transition-colors cursor-pointer ${
                      g.id === galaxy.id
                        ? 'border-white bg-white text-[#020208] font-semibold'
                        : 'border-white/15 text-white/70 hover:text-white hover:border-white/40'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: g.color }}
                    />
                    {g.name}
                  </button>
                ))}
                <button
                  onClick={() => onSwitchGalaxy(nextGalaxy.id)}
                  className="inline-flex items-center gap-1 border border-white/20 px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.14em] text-white/90 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  NEXT: {nextGalaxy.name} <ArrowRight className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* LEVEL 3/4 ONLY: Slim Collapsible Right-Side Telemetry Inspector (opens on demand) */}
      {activeSystem && activePlanet && drawerOpen && (
        <aside
          data-scroll-panel="true"
          className="pointer-events-auto self-end my-auto w-full sm:w-[330px] border border-white/15 bg-[#020208]/82 backdrop-blur-md p-3.5 max-h-[58vh] overflow-y-auto overflow-x-hidden relative"
        >
          <span className="pointer-events-none absolute -top-px -left-px h-2 w-2 border-t border-l border-white/60" />
          <span className="pointer-events-none absolute -top-px -right-px h-2 w-2 border-t border-r border-white/60" />
          <span className="pointer-events-none absolute -bottom-px -left-px h-2 w-2 border-b border-l border-white/60" />
          <span className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-white/60" />

          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
            <div>
              <div className="flex items-center gap-1.5 font-mono-hud text-[9.5px] tracking-[0.18em] text-[#A1A1AA]">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activeSystem.color }}
                />
                <span>{activeSystem.starName}</span>
                <span className="text-white/25">|</span>
                <span>{activePlanet.orbitRadius.toFixed(1)} AU</span>
              </div>
              <h2 className="mt-1 font-sans-ui text-base font-bold text-white leading-tight">
                {activePlanet.name}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#A1A1AA] leading-snug">
                {activePlanet.tagline}
              </p>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              title="Collapse telemetry panel"
              className="border border-white/15 p-1 text-white/60 hover:text-white hover:border-white/40 cursor-pointer shrink-0"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2.5 space-y-2.5">
            {activePlanet.moons.map((moon) => (
              <article
                key={moon.id}
                className="border border-white/10 bg-white/[0.02] p-2.5 hover:border-white/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-hud text-[8.5px] tracking-[0.18em]"
                    style={{ color: activePlanet.color }}
                  >
                    {moon.badge}
                  </span>
                  {moon.period && (
                    <span className="font-mono-hud text-[8.5px] text-[#71717A] tabular-nums">
                      {moon.period}
                    </span>
                  )}
                </div>

                <h3 className="mt-1 text-xs font-bold text-white leading-snug">
                  {moon.title}
                </h3>
                <p className="mt-1 text-[11px] text-[#A1A1AA] leading-relaxed">
                  {moon.summary}
                </p>

                {moon.impact && (
                  <div className="mt-1.5 font-mono-hud text-[9.5px] tracking-[0.08em] text-emerald-300">
                    METRIC // {moon.impact}
                  </div>
                )}

                {moon.concepts && moon.concepts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {moon.concepts.map((c) => (
                      <span
                        key={c}
                        className="font-mono-hud text-[8.5px] px-1.5 py-0.5 border border-white/10 bg-white/[0.03] text-white/75"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                {moon.link && (
                  <a
                    href={moon.link}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-mono-hud text-[9.5px] text-white/80 hover:text-white"
                  >
                    OPEN SIGNAL <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </aside>
      )}

      {/* Bottom Whisper-Thin Telemetry Bar (Replaces bulky bottom containers cleanly) */}
      <div className="pointer-events-auto mx-auto w-full max-w-6xl mt-auto flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        {!activeSystem ? (
          /* LEVEL 2: Minimal Space Caption + Slim Single-Row Solar System Selector Strip */
          <>
            <div className="border-l border-white/30 pl-3 max-w-sm">
              <div className="font-mono-hud text-[9px] tracking-[0.22em]" style={{ color: galaxy.color }}>
                GALAXY {galaxy.index} // {galaxy.solarSystems.length} SOLAR SYSTEMS
              </div>
              <div className="mt-0.5 text-xs text-white/90 font-medium">{galaxy.name}</div>
              <p className="text-[11px] text-[#A1A1AA] line-clamp-1">{galaxy.subtitle}</p>
              <div className="mt-0.5 hidden sm:block font-mono-hud text-[8.5px] tracking-[0.16em] text-white/45">
                HOVER STAR + SCROLL ↓ TO ENTER · SCROLL ↑ FOR UNIVERSE
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {galaxy.solarSystems.map((sys) => (
                <button
                  key={sys.id}
                  onClick={() => onSelectSystem(sys.id)}
                  onPointerEnter={() => onHoverTarget?.({ kind: 'system', galaxyId: galaxy.id, systemId: sys.id })}
                  onPointerLeave={() => onHoverTarget?.(null)}
                  className="group relative border border-white/15 bg-[#020208]/75 backdrop-blur-md px-3 py-1.5 hover:border-white/60 hover:bg-white/[0.06] transition-all cursor-pointer flex items-center gap-2"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: sys.color, boxShadow: `0 0 8px ${sys.color}` }}
                  />
                  <span className="font-mono-hud text-[10px] tracking-[0.14em] text-white font-semibold">
                    {sys.index} {sys.name}
                  </span>
                  <span className="hidden lg:inline font-mono-hud text-[9px] text-[#71717A]">
                    · {sys.period}
                  </span>
                  <ArrowRight className="h-3 w-3 text-white/50 group-hover:text-white group-hover:translate-x-0.5 transition-all" />

                  {/* Hover Preview Tooltip above strip */}
                  <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-2 w-60 border border-white/15 bg-[#020208]/95 p-2.5 text-left hidden sm:block">
                    <div className="font-mono-hud text-[9px] tracking-[0.15em]" style={{ color: sys.color }}>
                      {sys.role} · SCROLL ↓ OR CLICK
                    </div>
                    <p className="mt-1 text-[11px] text-[#A1A1AA] leading-snug line-clamp-2">
                      {sys.tagline}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </>
        ) : (
          /* LEVEL 3/4: Minimal Space-Photo Caption + Slim Single-Row Orbiting Planets Strip */
          activePlanet && (
            <>
              <div className="border-l border-white/30 pl-3 max-w-md">
                <div className="font-mono-hud text-[9px] tracking-[0.22em]" style={{ color: activeSystem.color }}>
                  {activeSystem.name} // {activePlanet.index} {activePlanet.name}
                </div>
                <div className="mt-0.5 text-xs text-white/90 font-medium line-clamp-1">
                  {activePlanet.moons[0]?.title ?? activePlanet.tagline}
                </div>
                <p className="text-[11px] text-[#A1A1AA] line-clamp-1">
                  {activePlanet.moons[0]?.impact
                    ? `${activePlanet.moons[0].impact} · ${activePlanet.tagline}`
                    : activePlanet.tagline}
                </p>
                <div className="mt-0.5 hidden sm:block font-mono-hud text-[8.5px] tracking-[0.16em] text-white/45">
                  SCROLL ↑ TO ZOOM OUT TO {galaxy.name}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {activeSystem.planets.map((planet) => {
                  const isSelected = planet.id === activePlanet.id;
                  return (
                    <button
                      key={planet.id}
                      onClick={() => onSelectPlanet(planet.id)}
                      onPointerEnter={() =>
                        onHoverTarget?.({
                          kind: 'planet',
                          galaxyId: galaxy.id,
                          systemId: activeSystem.id,
                          planetId: planet.id,
                        })
                      }
                      onPointerLeave={() => onHoverTarget?.(null)}
                      className={`group relative flex items-center gap-1.5 border px-2.5 py-1.5 font-mono-hud text-[10px] tracking-[0.12em] transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-white bg-white text-[#020208] font-semibold'
                          : 'border-white/15 bg-[#020208]/75 text-white/80 hover:border-white/45 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: planet.color }}
                      />
                      <span>{planet.index}</span>
                      <span>{planet.name}</span>

                      {/* Hover Telemetry Preview above button */}
                      <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-2 w-60 border border-white/15 bg-[#020208]/95 p-2.5 text-left text-white font-sans-ui font-normal hidden sm:block">
                        <div className="font-mono-hud text-[9px] tracking-[0.14em]" style={{ color: planet.color }}>
                          {planet.subtitle}
                        </div>
                        <p className="mt-1 text-[11px] text-[#A1A1AA] leading-snug line-clamp-2">
                          {planet.moons[0]?.summary ?? planet.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 border border-white/25 bg-[#020208]/80 px-2.5 py-1.5 font-mono-hud text-[10px] tracking-[0.14em] text-white hover:border-white/60 cursor-pointer"
                >
                  {drawerOpen ? 'HIDE' : 'TELEMETRY'} {drawerOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
                </button>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
