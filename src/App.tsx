import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowUpRight, Check, Copy, Github, Linkedin, Mail, Sparkles } from 'lucide-react';
import {
  BENTO_BUILDS,
  GALAXIES,
  MEMORY_POLAROIDS,
  SITE_META,
  STACK_GROUPS,
  STORY_BEATS,
  type GalaxyId,
} from './data/portfolio';
import { BigBangEngine, type HoverTarget, type ProjectedNode } from './webgl/BigBangEngine';
import { Preloader } from './components/Preloader';
import { GalaxyExplorer } from './components/GalaxyExplorer';
import { PolaroidArt } from './components/PolaroidArt';
import { computeTelemetryCallouts, type Rect } from './utils/hudLayout';

gsap.registerPlugin(ScrollTrigger);

function parseHashRoute(): { galaxyId: GalaxyId | null; systemId: string | null; planetId: string | null } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/').filter(Boolean);
  if (parts[0] === 'galaxy' && parts[1]) {
    const galaxy = GALAXIES.find((g) => g.id === parts[1]);
    if (galaxy) {
      if (parts[2]) {
        const system = galaxy.solarSystems.find((s) => s.id === parts[2]) ?? galaxy.solarSystems[0];
        const planet = system.planets.find((p) => p.id === parts[3]) ?? system.planets[0];
        return { galaxyId: galaxy.id, systemId: system.id, planetId: planet.id };
      }
      return { galaxyId: galaxy.id, systemId: null, planetId: null };
    }
  }
  return { galaxyId: null, systemId: null, planetId: null };
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BigBangEngine | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const initialRoute = parseHashRoute();

  const [preloaderDone, setPreloaderDone] = useState(false);
  const handlePreloaderComplete = useCallback(() => setPreloaderDone(true), []);

  const [calmMode, setCalmMode] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [scrollPct, setScrollPct] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [projectedGalaxies, setProjectedGalaxies] = useState<ProjectedNode[]>([]);
  const [projectedSolarSystems, setProjectedSolarSystems] = useState<ProjectedNode[]>([]);
  const [projectedPlanets, setProjectedPlanets] = useState<ProjectedNode[]>([]);

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [activeGalaxyId, setActiveGalaxyId] = useState<GalaxyId | null>(initialRoute.galaxyId);
  const [activeSystemId, setActiveSystemId] = useState<string | null>(initialRoute.systemId);
  const [activePlanetId, setActivePlanetId] = useState<string | null>(initialRoute.planetId);

  const raycastHoverRef = useRef<HoverTarget>(null);
  const uiHoverRef = useRef<HoverTarget>(null);
  const [hoveredTarget, setHoveredTarget] = useState<HoverTarget>(null);
  const zoomAccumRef = useRef(0);
  const zoomCooldownUntilRef = useRef(0);
  const lastWheelTsRef = useRef(0);

  const setUiHover = useCallback((target: HoverTarget) => {
    uiHoverRef.current = target;
    setHoveredTarget(target ?? raycastHoverRef.current);
  }, []);

  const [isHoldingCrunch, setIsHoldingCrunch] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);

  const openGalaxy = useCallback((galaxyId: GalaxyId, systemId?: string | null, planetId?: string | null) => {
    const galaxy = GALAXIES.find((g) => g.id === galaxyId) ?? GALAXIES[0];
    uiHoverRef.current = null;
    setHoveredTarget(null);
    if (!systemId) {
      setActiveGalaxyId(galaxy.id);
      setActiveSystemId(null);
      setActivePlanetId(null);
      window.history.replaceState(null, '', `#/galaxy/${galaxy.id}`);
      return;
    }

    const system = galaxy.solarSystems.find((s) => s.id === systemId) ?? galaxy.solarSystems[0];
    const targetPlanet = system.planets.find((p) => p.id === planetId)?.id ?? system.planets[0].id;
    setActiveGalaxyId(galaxy.id);
    setActiveSystemId(system.id);
    setActivePlanetId(targetPlanet);
    window.history.replaceState(null, '', `#/galaxy/${galaxy.id}/${system.id}/${targetPlanet}`);
  }, []);

  const exitSystem = useCallback(() => {
    if (!activeGalaxyId) return;
    uiHoverRef.current = null;
    setHoveredTarget(null);
    setActiveSystemId(null);
    setActivePlanetId(null);
    window.history.replaceState(null, '', `#/galaxy/${activeGalaxyId}`);
  }, [activeGalaxyId]);

  const closeGalaxy = useCallback(() => {
    uiHoverRef.current = null;
    setHoveredTarget(null);
    setActiveGalaxyId(null);
    setActiveSystemId(null);
    setActivePlanetId(null);
    window.history.replaceState(null, '', '#/');
  }, []);

  // Initialize Three.js Big Bang + Multi-Galaxy Engine
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new BigBangEngine({
      container: host,
      onGalaxyClick: (id) => openGalaxy(id),
      onSolarSystemClick: (galaxyId, systemId) => openGalaxy(galaxyId, systemId),
      onPlanetClick: (galaxyId, systemId, planetId) => openGalaxy(galaxyId, systemId, planetId),
      onGalaxiesProject: (projected) => setProjectedGalaxies(projected),
      onSolarSystemsProject: (projected) => setProjectedSolarSystems(projected),
      onPlanetsProject: (projected) => setProjectedPlanets(projected),
      onHoverChange: (target) => {
        raycastHoverRef.current = target;
        setHoveredTarget(uiHoverRef.current ?? target);
      },
    });

    engineRef.current = engine;
    engine.setCalmMode(calmMode);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [openGalaxy]);

  // Option A: Hover-Target Wheel Zoom In / Out (normal page scroll stays free on empty space)
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      if (now - lastWheelTsRef.current > 260) {
        zoomAccumRef.current = 0;
      }
      lastWheelTsRef.current = now;

      // Let expanded telemetry drawer scroll natively when hovered
      const scrollPanel = (e.target as HTMLElement | null)?.closest('[data-scroll-panel="true"]') as HTMLElement | null;
      if (scrollPanel) {
        const canScrollDown = scrollPanel.scrollTop + scrollPanel.clientHeight < scrollPanel.scrollHeight - 2;
        const canScrollUp = scrollPanel.scrollTop > 2;
        if ((e.deltaY > 0 && canScrollDown) || (e.deltaY < 0 && canScrollUp)) {
          return;
        }
      }

      if (now < zoomCooldownUntilRef.current) {
        if (activeGalaxyId) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      const hover = uiHoverRef.current ?? raycastHoverRef.current;

      // Level 1 Universe: Scroll DOWN while hovering a Galaxy -> zoom into its Solar Systems
      if (!activeGalaxyId) {
        if (hover?.kind === 'galaxy' && e.deltaY > 0) {
          e.preventDefault();
          e.stopPropagation();
          zoomAccumRef.current = Math.max(0, zoomAccumRef.current) + e.deltaY;
          if (zoomAccumRef.current >= 75) {
            zoomAccumRef.current = 0;
            zoomCooldownUntilRef.current = now + 520;
            openGalaxy(hover.id);
          }
        }
        return;
      }

      // Inside Level 2 (Solar Systems) or Level 3/4 (Selected Solar System): wheel controls cosmic depth
      e.preventDefault();
      e.stopPropagation();

      if (Math.sign(e.deltaY) !== Math.sign(zoomAccumRef.current) && zoomAccumRef.current !== 0) {
        zoomAccumRef.current = 0;
      }
      zoomAccumRef.current += e.deltaY;

      if (!activeSystemId) {
        if (zoomAccumRef.current >= 70 && hover?.kind === 'system') {
          zoomAccumRef.current = 0;
          zoomCooldownUntilRef.current = now + 520;
          openGalaxy(hover.galaxyId, hover.systemId);
        } else if (zoomAccumRef.current <= -85) {
          zoomAccumRef.current = 0;
          zoomCooldownUntilRef.current = now + 520;
          closeGalaxy();
        }
      } else {
        if (zoomAccumRef.current <= -85) {
          zoomAccumRef.current = 0;
          zoomCooldownUntilRef.current = now + 520;
          exitSystem();
        } else if (
          zoomAccumRef.current >= 65 &&
          hover?.kind === 'planet' &&
          hover.planetId !== activePlanetId
        ) {
          zoomAccumRef.current = 0;
          zoomCooldownUntilRef.current = now + 380;
          openGalaxy(hover.galaxyId, hover.systemId, hover.planetId);
        }
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, [activeGalaxyId, activeSystemId, activePlanetId, openGalaxy, exitSystem, closeGalaxy]);

  // Listen for OS prefers-reduced-motion changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setCalmMode(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync Explorer 3D state + Esc / hashchange listener
  useEffect(() => {
    engineRef.current?.setExplorerState(activeGalaxyId, activeSystemId, activePlanetId);
    if (activeGalaxyId) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [activeGalaxyId, activeSystemId, activePlanetId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeSystemId) {
          exitSystem();
        } else if (activeGalaxyId) {
          closeGalaxy();
        }
      }
    };
    const onHashChange = () => {
      const next = parseHashRoute();
      setActiveGalaxyId(next.galaxyId);
      setActiveSystemId(next.systemId);
      setActivePlanetId(next.planetId);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [activeGalaxyId, activeSystemId, exitSystem, closeGalaxy]);

  // Sync Calm / Reduced Motion mode
  useEffect(() => {
    engineRef.current?.setCalmMode(calmMode);
  }, [calmMode]);

  // Lenis + GSAP ScrollTrigger scroll-scrubbing loop
  useEffect(() => {
    const lenis = new Lenis({
      duration: calmMode ? 0.5 : 1.25,
      smoothWheel: true,
      wheelMultiplier: 0.9,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', () => {
      ScrollTrigger.update();
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setScrollPct(p);
      engineRef.current?.setProgress(p);
    });

    const rafTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(rafTick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal-card').forEach((card) => {
        gsap.fromTo(
          card,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 86%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });
    });

    return () => {
      ctx.revert();
      gsap.ticker.remove(rafTick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [calmMode]);

  const scrollToSection = useCallback(
    (id: string) => {
      if (activeGalaxyId) {
        closeGalaxy();
      }
      window.setTimeout(() => {
        const el = document.getElementById(id);
        if (!el) return;
        if (lenisRef.current) {
          lenisRef.current.scrollTo(el, { duration: 1.4 });
        } else {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, activeGalaxyId ? 80 : 0);
    },
    [activeGalaxyId, closeGalaxy]
  );

  const handleCardPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${x}%`);
    e.currentTarget.style.setProperty('--my', `${y}%`);
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SITE_META.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      window.location.href = `mailto:${SITE_META.email}`;
    }
  };

  const handleCrunchStart = () => {
    setIsHoldingCrunch(true);
    engineRef.current?.setHoldingCrunch(true);
  };

  const handleCrunchEnd = () => {
    setIsHoldingCrunch(false);
    engineRef.current?.setHoldingCrunch(false);
  };

  const activeGalaxyConfig = GALAXIES.find((g) => g.id === activeGalaxyId) ?? null;
  const activeSystemConfig =
    activeGalaxyConfig && activeSystemId
      ? activeGalaxyConfig.solarSystems.find((s) => s.id === activeSystemId) ??
        activeGalaxyConfig.solarSystems[0]
      : null;

  const heroOpacity = Math.max(0, 1 - scrollPct / 0.12);
  const heroScale = 1 + Math.min(0.18, scrollPct * 1.4);

  // Active Observatory bottom HUD beat matching zoomed-out Level-1 deep field (0.24 -> 0.48)
  const activeBeatIdx =
    scrollPct < 0.14 ? -1 : scrollPct < 0.24 ? 0 : scrollPct < 0.50 ? 1 : scrollPct < 0.60 ? 2 : -1;
  const activeBeat = activeBeatIdx >= 0 ? STORY_BEATS[activeBeatIdx] : null;
  const showOrbitHint = preloaderDone && !activeGalaxyConfig && scrollPct > 0.12 && scrollPct < 0.64;

  // Collision-free SVG telemetry solver for Level-1 Galaxies
  const isCompactViewport = viewport.w < 700;
  const visibleGalaxies = !activeGalaxyConfig
    ? projectedGalaxies.filter((p) => p.visible && p.x > 16 && p.x < viewport.w - 16 && p.y > 48 && p.y < viewport.h - 48)
    : [];
  const galaxyAvoidRects: Rect[] = [
    { x: Math.max(0, viewport.w * 0.5 - 260), y: 0, w: Math.min(520, viewport.w), h: 74 },
    ...(viewport.w >= 1024
      ? [{ x: viewport.w - 76, y: viewport.h * 0.25, w: 76, h: viewport.h * 0.5 }]
      : []),
    ...(activeBeat
      ? [{ x: 0, y: viewport.h - 118, w: Math.min(440, viewport.w * 0.72), h: 118 }]
      : []),
    ...(showOrbitHint ? [{ x: viewport.w - 300, y: viewport.h - 56, w: 300, h: 56 }] : []),
  ];
  const galaxyCallouts = computeTelemetryCallouts(
    visibleGalaxies.map((proj) => ({
      id: proj.id,
      x: proj.x,
      y: proj.y,
      coreRadius: isCompactViewport ? 36 : 66,
      boxWidth: isCompactViewport ? 138 : 186,
      boxHeight: 40,
    })),
    viewport.w,
    viewport.h,
    galaxyAvoidRects
  );

  // Level-2 Solar System Stars inside a selected Galaxy (e.g. Viosa, Edumind, Karuyaki in Career)
  const topExplorerClear = isCompactViewport ? 92 : 68;
  const bottomExplorerTop = viewport.h - (isCompactViewport ? 104 : 76);
  const visibleSolarSystems =
    activeGalaxyConfig && !activeSystemConfig && projectedSolarSystems.some((s) => s.visible)
      ? projectedSolarSystems.filter(
          (s) => s.visible && s.x > 20 && s.x < viewport.w - 20 && s.y > topExplorerClear && s.y < bottomExplorerTop
        )
      : [];
  const explorerClusterAvoidRects: Rect[] = [
    { x: 0, y: 0, w: viewport.w, h: topExplorerClear },
    { x: 0, y: bottomExplorerTop, w: viewport.w, h: viewport.h - bottomExplorerTop },
  ];
  const solarSystemCallouts =
    activeGalaxyConfig && !activeSystemConfig
      ? computeTelemetryCallouts(
          visibleSolarSystems.map((proj) => ({
            id: proj.id,
            x: proj.x,
            y: proj.y,
            coreRadius: isCompactViewport ? 28 : 46,
            boxWidth: isCompactViewport ? 134 : 180,
            boxHeight: 40,
          })),
          viewport.w,
          viewport.h,
          explorerClusterAvoidRects
        )
      : [];

  // Level-3/4 Orbiting Planets inside a selected Solar System (full open sky)
  const visiblePlanets =
    activeGalaxyConfig && activeSystemConfig && projectedPlanets.some((p) => p.visible)
      ? projectedPlanets.filter(
          (p) =>
            p.visible &&
            p.x > 20 &&
            p.x < viewport.w - 20 &&
            p.y > topExplorerClear &&
            p.y < bottomExplorerTop
        )
      : [];
  const planetDrawerAvoidRects: Rect[] = [
    { x: 0, y: 0, w: viewport.w, h: topExplorerClear },
    { x: 0, y: bottomExplorerTop, w: viewport.w, h: viewport.h - bottomExplorerTop },
  ];
  const planetCallouts =
    activeGalaxyConfig && activeSystemConfig
      ? computeTelemetryCallouts(
          visiblePlanets.map((proj) => ({
            id: proj.id,
            x: proj.x,
            y: proj.y,
            coreRadius: isCompactViewport ? 28 : 48,
            boxWidth: isCompactViewport ? 124 : 172,
            boxHeight: 36,
          })),
          viewport.w,
          viewport.h,
          planetDrawerAvoidRects
        )
      : [];

  return (
    <div className={`relative min-h-screen bg-[#020208] text-[#F4F4F6] ${calmMode ? 'calm-mode' : ''}`}>
      <Preloader onComplete={handlePreloaderComplete} />

      {/* Fixed 3D Big Bang + Multi-Galaxy + Solar WebGL Stage */}
      <div ref={canvasHostRef} className="fixed inset-0 z-0 w-full h-full" aria-hidden="true" />

      {/* Minimal SpaceX/NASA SVG Telemetry HUD for Multi-Galaxy Deep Field (Level 1) */}
      {!activeGalaxyConfig && galaxyCallouts.length > 0 && (
        <div className="fixed inset-0 z-[25] pointer-events-none overflow-hidden">
          <svg className="absolute inset-0 h-full w-full pointer-events-none">
            {galaxyCallouts.map((c) => {
              const proj = visibleGalaxies.find((v) => v.id === c.id);
              const g = GALAXIES.find((item) => item.id === c.id);
              if (!proj || !g) return null;
              const isHov = hoveredTarget?.kind === 'galaxy' && hoveredTarget.id === g.id;
              const r = isCompactViewport ? 5 : isHov ? 9 : 6;
              return (
                <g key={g.id} opacity={Math.min(1, proj.scale)}>
                  {/* Open target reticle leaving galactic core unobstructed */}
                  <circle
                    cx={c.targetX}
                    cy={c.targetY}
                    r={r}
                    fill="none"
                    stroke={g.color}
                    strokeWidth={isHov ? '1.5' : '1'}
                    opacity={isHov ? '1' : '0.85'}
                  />
                  <line x1={c.targetX - r - 4} y1={c.targetY} x2={c.targetX - r + 1} y2={c.targetY} stroke={g.color} strokeWidth="1" />
                  <line x1={c.targetX + r - 1} y1={c.targetY} x2={c.targetX + r + 4} y2={c.targetY} stroke={g.color} strokeWidth="1" />
                  <polyline
                    points={`${c.targetX},${c.targetY} ${c.elbowX},${c.elbowY} ${c.labelX},${c.labelY}`}
                    fill="none"
                    stroke={isHov ? 'rgba(255,255,255,0.78)' : 'rgba(244,244,246,0.42)'}
                    strokeWidth="1"
                  />
                  <circle cx={c.elbowX} cy={c.elbowY} r="1.5" fill="rgba(244,244,246,0.65)" />
                </g>
              );
            })}
          </svg>

          {galaxyCallouts.map((c) => {
            const g = GALAXIES.find((item) => item.id === c.id);
            if (!g) return null;
            const isLeft = c.align === 'left';
            const isHov = hoveredTarget?.kind === 'galaxy' && hoveredTarget.id === g.id;
            return (
              <button
                key={g.id}
                onClick={() => openGalaxy(g.id)}
                onPointerEnter={() => setUiHover({ kind: 'galaxy', id: g.id })}
                onPointerLeave={() => setUiHover(null)}
                style={{
                  transform: `translate3d(${c.labelX}px, ${c.labelY}px, 0) translate(${isLeft ? '6px' : 'calc(-100% - 6px)'}, -50%)`,
                }}
                className={`pointer-events-auto group absolute top-0 left-0 cursor-pointer py-0.5 transition-colors ${
                  isLeft ? 'border-l pl-2 text-left' : 'border-r pr-2 text-right'
                } ${isHov ? 'border-white' : 'border-white/25 hover:border-white/75'}`}
              >
                <div className={`flex items-center gap-1.5 font-mono-hud text-[10px] tracking-[0.2em] ${isLeft ? '' : 'justify-end'}`}>
                  <span style={{ color: g.color }}>{g.index}</span>
                  <span className={`font-semibold text-white ${isHov ? 'underline' : 'group-hover:underline'}`}>
                    {g.name}
                  </span>
                </div>
                <div className="font-mono-hud text-[8.5px] tracking-[0.14em] text-[#71717A] uppercase">
                  {g.morphology} · {(g.starCount / 1000).toFixed(0)}K STARS
                </div>
                <div
                  className={`mt-0.5 overflow-hidden transition-all duration-200 font-mono-hud text-[9px] tracking-[0.12em] text-white/90 whitespace-nowrap ${
                    isHov ? 'max-h-8 opacity-100' : 'max-h-0 opacity-0 group-hover:max-h-8 group-hover:opacity-100'
                  }`}
                >
                  SCROLL ↓ TO ENTER · CLICK ↗
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal SpaceX/NASA SVG Telemetry Markers for Level-2 Solar System Stars inside a Galaxy */}
      {activeGalaxyConfig && !activeSystemConfig && solarSystemCallouts.length > 0 && (
        <div className="fixed inset-0 z-[35] pointer-events-none overflow-hidden">
          <svg className="absolute inset-0 h-full w-full pointer-events-none">
            {solarSystemCallouts.map((c) => {
              const proj = visibleSolarSystems.find((v) => v.id === c.id);
              const sys = activeGalaxyConfig.solarSystems.find((s) => s.id === c.id);
              if (!proj || !sys) return null;
              const isHov = hoveredTarget?.kind === 'system' && hoveredTarget.systemId === sys.id;
              return (
                <g key={sys.id} opacity={Math.min(1, proj.scale)}>
                  <circle
                    cx={c.targetX}
                    cy={c.targetY}
                    r={isHov ? '8' : '5.5'}
                    fill="none"
                    stroke={sys.color}
                    strokeWidth={isHov ? '1.5' : '1'}
                  />
                  <polyline
                    points={`${c.targetX},${c.targetY} ${c.elbowX},${c.elbowY} ${c.labelX},${c.labelY}`}
                    fill="none"
                    stroke={isHov ? 'rgba(255,255,255,0.82)' : 'rgba(244,244,246,0.45)'}
                    strokeWidth="1"
                  />
                  <circle cx={c.elbowX} cy={c.elbowY} r="1.5" fill="rgba(244,244,246,0.68)" />
                </g>
              );
            })}
          </svg>

          {solarSystemCallouts.map((c) => {
            const sys = activeGalaxyConfig.solarSystems.find((s) => s.id === c.id);
            if (!sys) return null;
            const isLeft = c.align === 'left';
            const isHov = hoveredTarget?.kind === 'system' && hoveredTarget.systemId === sys.id;
            return (
              <button
                key={sys.id}
                onClick={() => openGalaxy(activeGalaxyConfig.id, sys.id)}
                onPointerEnter={() =>
                  setUiHover({ kind: 'system', galaxyId: activeGalaxyConfig.id, systemId: sys.id })
                }
                onPointerLeave={() => setUiHover(null)}
                style={{
                  transform: `translate3d(${c.labelX}px, ${c.labelY}px, 0) translate(${isLeft ? '6px' : 'calc(-100% - 6px)'}, -50%)`,
                }}
                className={`pointer-events-auto group absolute top-0 left-0 cursor-pointer bg-[#020208]/75 backdrop-blur-[2px] py-0.5 ${
                  isLeft ? 'border-l pl-2 pr-1.5 text-left' : 'border-r pr-2 pl-1.5 text-right'
                } ${isHov ? 'border-white' : 'border-white/25 hover:border-white/75'}`}
              >
                <div className={`flex items-center gap-1.5 font-mono-hud text-[10px] tracking-[0.18em] ${isLeft ? '' : 'justify-end'}`}>
                  <span style={{ color: sys.color }}>{sys.index}</span>
                  <span className={`font-semibold text-white ${isHov ? 'underline' : 'group-hover:underline'}`}>
                    {sys.name}
                  </span>
                </div>
                <div className="font-mono-hud text-[8.5px] tracking-[0.14em] text-[#A1A1AA]">
                  SOLAR SYSTEM · {sys.planets.length} PLANETS
                </div>
                <div
                  className={`overflow-hidden transition-all duration-200 font-mono-hud text-[8.5px] text-white/90 whitespace-nowrap ${
                    isHov ? 'max-h-8 opacity-100' : 'max-h-0 opacity-0 group-hover:max-h-8 group-hover:opacity-100'
                  }`}
                >
                  SCROLL ↓ TO ENTER · CLICK ↗
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal SpaceX/NASA SVG Telemetry Markers for Orbiting Planets (inside Solar System sky) */}
      {activeGalaxyConfig && activeSystemConfig && planetCallouts.length > 0 && (
        <div className="fixed inset-0 z-[35] pointer-events-none overflow-hidden">
          <svg className="absolute inset-0 h-full w-full pointer-events-none">
            {planetCallouts.map((c) => {
              const proj = visiblePlanets.find((v) => v.id === c.id);
              const cfg = activeSystemConfig.planets.find((p) => p.id === c.id);
              if (!proj || !cfg) return null;
              const isSelected = activePlanetId === cfg.id;
              return (
                <g key={cfg.id} opacity={Math.min(1, proj.scale)}>
                  <circle
                    cx={c.targetX}
                    cy={c.targetY}
                    r={isSelected ? '5' : '3.5'}
                    fill="none"
                    stroke={cfg.color}
                    strokeWidth="1"
                  />
                  <polyline
                    points={`${c.targetX},${c.targetY} ${c.elbowX},${c.elbowY} ${c.labelX},${c.labelY}`}
                    fill="none"
                    stroke={isSelected ? 'rgba(255,255,255,0.68)' : 'rgba(244,244,246,0.32)'}
                    strokeWidth="1"
                  />
                </g>
              );
            })}
          </svg>

          {planetCallouts.map((c) => {
            const cfg = activeSystemConfig.planets.find((p) => p.id === c.id);
            if (!cfg) return null;
            const isLeft = c.align === 'left';
            const isSelected = activePlanetId === cfg.id;
            return (
              <button
                key={cfg.id}
                onClick={() => openGalaxy(activeGalaxyConfig.id, activeSystemConfig.id, cfg.id)}
                onPointerEnter={() =>
                  setUiHover({
                    kind: 'planet',
                    galaxyId: activeGalaxyConfig.id,
                    systemId: activeSystemConfig.id,
                    planetId: cfg.id,
                  })
                }
                onPointerLeave={() => setUiHover(null)}
                style={{
                  transform: `translate3d(${c.labelX}px, ${c.labelY}px, 0) translate(${isLeft ? '5px' : 'calc(-100% - 5px)'}, -50%)`,
                }}
                className={`pointer-events-auto group absolute top-0 left-0 cursor-pointer bg-[#020208]/70 backdrop-blur-[2px] py-0.5 ${
                  isLeft ? 'border-l pl-2 pr-1.5 text-left' : 'border-r pr-2 pl-1.5 text-right'
                } ${isSelected ? 'border-white/75' : 'border-white/25 hover:border-white/65'}`}
              >
                <div className={`flex items-center gap-1.5 font-mono-hud text-[9.5px] tracking-[0.16em] ${isLeft ? '' : 'justify-end'}`}>
                  <span style={{ color: cfg.color }}>{cfg.index}</span>
                  <span className={`font-semibold ${isSelected ? 'text-white' : 'text-white/80 group-hover:text-white'}`}>
                    {cfg.name}
                  </span>
                </div>
                <div className="max-h-0 overflow-hidden opacity-0 group-hover:max-h-8 group-hover:opacity-100 transition-all duration-200 font-mono-hud text-[8.5px] text-[#A1A1AA] whitespace-nowrap">
                  {cfg.orbitRadius.toFixed(1)} AU · {cfg.subtitle} ↗
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal Bottom Telemetry Beat Readout */}
      {!activeGalaxyConfig && activeBeat && (
        <div className="fixed bottom-5 left-4 sm:left-8 z-30 pointer-events-none max-w-xs sm:max-w-md border-l border-white/25 pl-3 transition-opacity duration-500">
          <div className="font-mono-hud text-[9px] tracking-[0.24em] text-sky-300/90 tabular-nums">
            {activeBeat.eyebrow}
          </div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="font-serif-display italic text-xl sm:text-2xl text-white">
              {activeBeat.word}
            </span>
            <span className="text-[11px] sm:text-xs text-[#A1A1AA] leading-snug">{activeBeat.sub}</span>
          </div>
        </div>
      )}

      {/* Subtle Orbit Telemetry Hint */}
      {showOrbitHint && (
        <div className="fixed bottom-5 right-6 z-30 pointer-events-none hidden sm:block font-mono-hud text-[9px] tracking-[0.2em] text-white/45">
          {hoveredTarget?.kind === 'galaxy'
            ? 'SCROLL ↓ TO ZOOM INTO GALAXY · CLICK TO OPEN'
            : 'HOVER NODE + SCROLL ↓ TO DIVE · RMB-DRAG ORBIT'}
        </div>
      )}

      {/* Persistent Top Hairline Telemetry Navbar */}
      {!activeGalaxyConfig && (
        <header
          className={`fixed top-3.5 inset-x-0 z-30 flex justify-center px-3 transition-all duration-700 ${
            preloaderDone ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}
        >
          <nav className="border border-white/15 bg-[#020208]/75 backdrop-blur-md flex items-center gap-2 sm:gap-5 px-3 sm:px-4 py-1.5 max-w-full">
            <button
              onClick={() => scrollToSection('hero')}
              className="flex items-center gap-1.5 font-mono-hud text-[11px] font-semibold tracking-[0.18em] text-white px-1.5 py-0.5 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
              {SITE_META.monogram}
            </button>

            <div className="hidden md:flex items-center gap-4 font-mono-hud text-[11px] tracking-[0.12em] text-[#A1A1AA]">
              {[
                { label: 'GALAXIES', id: 'formation' },
                { label: 'SOLAR', id: 'planets' },
                { label: 'IMPACT', id: 'impact' },
                { label: 'MEMORIES', id: 'memories' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => scrollToSection(item.id)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setCalmMode((prev) => !prev)}
              title="Toggle reduced motion"
              className="font-mono-hud text-[9.5px] tracking-[0.16em] px-2 py-0.5 border border-white/15 text-[#A1A1AA] hover:text-white hover:border-white/40 transition-colors cursor-pointer shrink-0"
            >
              {calmMode ? 'CALM' : 'CINEMA'}
            </button>

            <button
              onClick={() => scrollToSection('contact')}
              className="bg-[#F4F4F6] text-[#020208] px-3 py-0.5 font-mono-hud text-[10.5px] tracking-[0.14em] font-semibold hover:bg-white transition-colors cursor-pointer shrink-0"
            >
              SIGNAL
            </button>
          </nav>
        </header>
      )}

      {/* Right Edge Telemetry Altitude Meter */}
      {!activeGalaxyConfig && (
        <aside
          aria-hidden="true"
          className="fixed right-3.5 top-1/2 -translate-y-1/2 z-30 hidden lg:flex flex-col items-center gap-2.5"
        >
          <span className="font-mono-hud text-[9px] tracking-[0.18em] text-white/45 tabular-nums">
            {String(Math.round(scrollPct * 100)).padStart(2, '0')}%
          </span>
          <div className="h-32 w-[1px] bg-white/15 relative overflow-hidden">
            <div
              className="w-full bg-white transition-all duration-75"
              style={{ height: `${scrollPct * 100}%` }}
            />
          </div>
          <span className="font-mono-hud text-[8.5px] tracking-[0.16em] text-white/40 tabular-nums">
            τ {scrollPct.toFixed(2)}
          </span>
        </aside>
      )}

      {/* MAIN SCROLL CONTENT */}
      <main
        className={`relative z-20 transition-opacity duration-300 ${
          activeGalaxyConfig ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {/* 01 · THE SINGULARITY HERO */}
        <section id="hero" className="relative h-[165vh]">
          <div
            className="sticky top-0 flex h-screen flex-col items-center justify-between px-6 py-24 text-center pointer-events-none"
            style={{ opacity: heroOpacity, transform: `scale(${heroScale})` }}
          >
            <div className="font-mono-hud text-[10px] sm:text-xs tracking-[0.3em] text-[#71717A] uppercase">
              01 · SINGULARITY · POV 00
            </div>

            <div className="max-w-4xl flex flex-col items-center gap-16 sm:gap-24">
              <h1 className="font-sans-ui text-5xl sm:text-7xl md:text-8xl font-bold tracking-[-0.04em] text-[#F4F4F6]">
                {SITE_META.name}
              </h1>
              <p className="font-serif-display italic text-2xl sm:text-4xl text-[#E2E8F0]/90">
                {SITE_META.punchline}
              </p>
            </div>

            <div className="flex flex-col items-center gap-3">
              <span className="font-mono-hud text-[11px] tracking-[0.25em] text-white/75 uppercase">
                Scroll to ignite
              </span>
              <ArrowDown className="h-4 w-4 text-white/60 animate-bounce" />
            </div>
          </div>
        </section>

        {/* 02 · COSMIC FORMATION (Clear 3D flight — captions sit cleanly at bottom HUD) */}
        <section id="formation" className="relative pointer-events-none">
          {STORY_BEATS.map((beat) => (
            <div key={beat.id} className="min-h-[86vh] pointer-events-none" />
          ))}
        </section>

        {/* 03 · THE GALAXY & SOLAR HUB (Minimal top cue + bottom dock, unobstructed 3D center) */}
        <section id="planets" className="relative min-h-[125vh] flex flex-col justify-between px-6 py-24 pointer-events-none">
          <div className="mx-auto max-w-xl text-center">
            <div className="font-mono-hud text-[10px] tracking-[0.28em] text-[#71717A]">
              03 · UNIVERSE → GALAXIES → PLANETS
            </div>
            <h2 className="mt-2 font-sans-ui text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Select a Galaxy
            </h2>
          </div>

          {/* Interactive 3-Galaxy Telemetry Dock */}
          <div className="mx-auto flex flex-wrap justify-center gap-2.5 pointer-events-auto">
            {GALAXIES.map((galaxy) => (
              <button
                key={galaxy.id}
                onClick={() => openGalaxy(galaxy.id)}
                className="border border-white/15 bg-[#020208]/75 backdrop-blur-md flex items-center gap-2.5 px-4 py-2 text-xs hover:border-white/55 hover:bg-white/[0.04] transition-all cursor-pointer"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: galaxy.color, boxShadow: `0 0 10px ${galaxy.color}` }}
                />
                <span className="font-mono-hud text-[10px] text-[#71717A]">{galaxy.index}</span>
                <span className="font-mono-hud font-semibold tracking-[0.14em] text-white">{galaxy.name}</span>
                <span className="hidden sm:inline font-mono-hud text-[10px] text-[#A1A1AA]">· {galaxy.shortLabel}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 04 · THE IMPACT BENTO (Zero-Click Summary) */}
        <section id="impact" className="relative mx-auto max-w-6xl px-6 py-28">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <div className="font-mono-hud text-[10px] tracking-[0.28em] text-[#71717A]">
                04 · IMPACT BENTO
              </div>
              <h2 className="mt-2 font-sans-ui text-3xl sm:text-5xl font-bold tracking-tight">
                Proof in Orbit
              </h2>
            </div>
            <p className="font-serif-display italic text-xl text-[#A1A1AA]">
              Production systems, Scopus R&amp;D &amp; architecture concepts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {BENTO_BUILDS.map((build) => (
              <article
                key={build.id}
                onPointerMove={handleCardPointerMove}
                className={`reveal-card obsidian-glass liquid-sheen rounded-2xl p-6 sm:p-7 bg-gradient-to-br ${build.accent} transition-transform duration-300 hover:-translate-y-1`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-hud text-[10px] tracking-[0.2em] text-[#A1A1AA]">
                    {build.tag}
                  </span>
                  <span className="font-mono-hud text-xs font-semibold px-2.5 py-1 rounded-full bg-white/10 text-white">
                    {build.metric}
                  </span>
                </div>

                <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#F4F4F6]">{build.title}</h3>
                <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">{build.summary}</p>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                  <div className="flex flex-wrap gap-1.5">
                    {build.stack.map((tech) => (
                      <span
                        key={tech}
                        className="font-mono-hud text-[10px] px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/10 text-white/80"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                  {build.link && (
                    <a
                      href={build.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono-hud text-[11px] text-white/80 hover:text-white"
                    >
                      GITHUB <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Tech Stack Matrix */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STACK_GROUPS.map((group) => (
              <div key={group.label} className="reveal-card obsidian-glass rounded-2xl p-5">
                <div className="font-mono-hud text-[10px] tracking-[0.2em] text-[#71717A]">
                  {group.label}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span
                      key={item}
                      className="text-xs px-2.5 py-1 rounded-full bg-white/[0.05] text-[#E2E8F0] border border-white/10"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 05 · ZERO-G MEMORIES */}
        <section id="memories" className="relative mx-auto max-w-6xl px-6 py-28">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-14">
            <div>
              <div className="font-mono-hud text-[10px] tracking-[0.28em] text-[#71717A]">
                05 · ZERO-G MEMORIES
              </div>
              <h2 className="mt-2 font-sans-ui text-3xl sm:text-5xl font-bold tracking-tight">
                Companies, Stage &amp; Milestones
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-sm">
              Teams shipped with, college LOA/LORs, and invitations to judge &amp; lead workshops.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 items-start">
            {MEMORY_POLAROIDS.map((mem) => (
              <div
                key={mem.id}
                className={`reveal-card group polaroid-dark rounded-2xl p-3.5 ${mem.tilt} hover:rotate-0 hover:-translate-y-2`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/10">
                  <PolaroidArt item={mem} />
                </div>

                <div className="mt-3.5 px-1 pb-1">
                  <div className="flex items-center justify-between font-mono-hud text-[9px] tracking-[0.18em] text-[#71717A]">
                    <span>{mem.code}</span>
                    <span>{mem.period}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-white">{mem.title}</h3>
                  <p className="font-mono-hud text-[10px] text-sky-300/80">{mem.role}</p>
                  <p className="mt-2 text-xs text-[#A1A1AA] leading-relaxed">{mem.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 06 · THE BIG CRUNCH */}
        <section id="crunch" className="relative flex min-h-[95vh] flex-col items-center justify-center px-6 text-center">
          <div className="max-w-lg space-y-6">
            <div className="font-mono-hud text-[10px] tracking-[0.28em] text-[#71717A]">
              06 · THE BIG CRUNCH
            </div>
            <h2 className="font-serif-display italic text-4xl sm:text-6xl text-[#F4F4F6]">
              Collapse the universe.
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              Press and hold the singularity core to bend gravity inward — release to trigger a shockwave.
            </p>

            <div className="pt-4 flex justify-center">
              <button
                onPointerDown={handleCrunchStart}
                onPointerUp={handleCrunchEnd}
                onPointerLeave={handleCrunchEnd}
                onPointerCancel={handleCrunchEnd}
                className={`relative flex items-center gap-3 rounded-full px-7 py-4 font-mono-hud text-xs tracking-[0.2em] uppercase transition-all duration-300 cursor-pointer select-none ${
                  isHoldingCrunch
                    ? 'bg-white text-[#030305] scale-95 shadow-[0_0_70px_14px_rgba(255,255,255,0.65)]'
                    : 'obsidian-glass text-white hover:border-white/45 hover:scale-105'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                {isHoldingCrunch ? 'COMPRESSING SINGULARITY...' : 'HOLD TO OVERDRIVE CORE'}
              </button>
            </div>
          </div>
        </section>

        {/* 07 · CONTACT US */}
        <section
          id="contact"
          className="relative bg-[#F4F4F6] text-[#030305] px-6 py-24 sm:py-32 rounded-t-[2.25rem] shadow-[0_-40px_120px_rgba(0,0,0,0.9)]"
        >
          <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7 space-y-6">
                <div className="font-mono-hud text-[11px] tracking-[0.25em] text-[#52525B]">
                  07 · CONTACT US · HORIZON REACHED
                </div>
                <h2 className="font-sans-ui text-4xl sm:text-6xl font-bold tracking-[-0.03em] leading-[1.02]">
                  Still learning. <br />
                  <span className="font-serif-display italic font-normal text-5xl sm:text-7xl">
                    Always shipping.
                  </span>
                </h2>
                <p className="max-w-md text-sm sm:text-base text-[#3F3F46] leading-relaxed">
                  Got a hard systems problem, an AI/IoT prototype, a speaking/judging invite, or a product to ship?
                  Drop a signal directly.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-2 rounded-full bg-[#030305] text-white px-5 py-3 text-xs font-mono-hud tracking-wider hover:bg-black/85 transition-colors cursor-pointer"
                  >
                    {copiedEmail ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    {copiedEmail ? 'EMAIL COPIED' : SITE_META.email}
                  </button>

                  <a
                    href={SITE_META.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-3 text-xs font-semibold hover:bg-black/5 transition-colors"
                  >
                    <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                  </a>

                  <a
                    href={SITE_META.github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-3 text-xs font-semibold hover:bg-black/5 transition-colors"
                  >
                    <Github className="h-3.5 w-3.5" /> GitHub
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-black/10 bg-white p-6 sm:p-8 shadow-xl">
                <div className="flex items-center justify-between mb-5">
                  <span className="font-mono-hud text-[11px] tracking-[0.2em] text-[#52525B]">
                    TRANSMIT MESSAGE
                  </span>
                  <Mail className="h-4 w-4 text-[#52525B]" />
                </div>

                {inquirySent ? (
                  <div className="py-10 text-center space-y-3">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#030305] text-white">
                      <Check className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold">Signal Prepared</h3>
                    <p className="text-xs text-[#52525B]">
                      Your mail client should open — or copy <span className="font-mono-hud">{SITE_META.email}</span>{' '}
                      directly.
                    </p>
                    <button
                      onClick={() => setInquirySent(false)}
                      className="text-xs font-mono-hud underline cursor-pointer"
                    >
                      SEND ANOTHER
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const sender = String(formData.get('name') ?? '');
                      const msg = String(formData.get('message') ?? '');
                      window.location.href = `mailto:${SITE_META.email}?subject=${encodeURIComponent(
                        `Portfolio Signal from ${sender || 'Visitor'}`
                      )}&body=${encodeURIComponent(msg)}`;
                      setInquirySent(true);
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label className="block font-mono-hud text-[10px] tracking-[0.18em] text-[#52525B] mb-1.5">
                        YOUR NAME
                      </label>
                      <input
                        name="name"
                        required
                        placeholder="Alex / Recruiter / Founder"
                        className="w-full rounded-xl border border-black/15 bg-[#F9F9FB] px-3.5 py-2.5 text-sm outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-hud text-[10px] tracking-[0.18em] text-[#52525B] mb-1.5">
                        WHAT ARE WE BUILDING?
                      </label>
                      <textarea
                        name="message"
                        rows={3}
                        required
                        placeholder="Quick note, role, workshop invite, or wild idea..."
                        className="w-full rounded-xl border border-black/15 bg-[#F9F9FB] px-3.5 py-2.5 text-sm outline-none focus:border-black resize-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-[#030305] text-white py-3 font-mono-hud text-xs tracking-[0.18em] uppercase hover:bg-black/85 transition-colors cursor-pointer"
                    >
                      Launch Email Signal ↗
                    </button>
                  </form>
                )}
              </div>
            </div>

            <footer className="mt-20 pt-8 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#52525B]">
              <div className="font-mono-hud">
                © {new Date().getFullYear()} {SITE_META.name} · BUILT WITH THREE.JS + LENIS + GSAP
              </div>
              <div className="flex items-center gap-5 font-mono-hud text-[11px]">
                <a href={SITE_META.oldPortfolio} target="_blank" rel="noreferrer" className="hover:text-black">
                  V1 ARCHIVE ↗
                </a>
                <button onClick={() => scrollToSection('planets')} className="hover:text-black cursor-pointer">
                  GALAXIES ↑
                </button>
                <a
                  href={`mailto:${SITE_META.email}?subject=Request%20Resume%20PDF`}
                  className="rounded-full border border-black/20 px-3 py-1 text-black hover:bg-black hover:text-white transition-colors"
                >
                  CV ↗
                </a>
              </div>
            </footer>
          </div>
        </section>
      </main>

      {/* In-Depth Galaxy -> Solar System -> Planet -> Moon Explorer */}
      {activeGalaxyConfig && (
        <GalaxyExplorer
          galaxy={activeGalaxyConfig}
          selectedSystemId={activeSystemId}
          selectedPlanetId={activePlanetId}
          onSelectSystem={(systemId) => openGalaxy(activeGalaxyConfig.id, systemId)}
          onExitSystem={exitSystem}
          onSelectPlanet={(planetId) =>
            activeSystemConfig && openGalaxy(activeGalaxyConfig.id, activeSystemConfig.id, planetId)
          }
          onSwitchGalaxy={(galaxyId) => openGalaxy(galaxyId)}
          onClose={closeGalaxy}
          onHoverTarget={setUiHover}
        />
      )}
    </div>
  );
}
