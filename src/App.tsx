import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowUpRight, Check, Copy, Github, Linkedin, Mail, Sparkles } from 'lucide-react';
import {
  BENTO_BUILDS,
  MEMORY_POLAROIDS,
  PLANETS,
  SITE_META,
  STACK_GROUPS,
  STORY_BEATS,
  type PlanetConfig,
} from './data/portfolio';
import { BigBangEngine, type ProjectedPlanet } from './webgl/BigBangEngine';
import { Preloader } from './components/Preloader';
import { PlanetDrawer } from './components/PlanetDrawer';
import { PolaroidArt } from './components/PolaroidArt';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BigBangEngine | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [preloaderDone, setPreloaderDone] = useState(false);
  const handlePreloaderComplete = useCallback(() => setPreloaderDone(true), []);
  const [calmMode, setCalmMode] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [projectedPlanets, setProjectedPlanets] = useState<ProjectedPlanet[]>([]);
  const [hoveredPlanet, setHoveredPlanet] = useState<PlanetConfig['id'] | null>(null);
  const [activePlanet, setActivePlanet] = useState<PlanetConfig['id'] | null>(null);
  const [isHoldingCrunch, setIsHoldingCrunch] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);

  // Initialize Three.js Big Bang Engine
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new BigBangEngine({
      container: host,
      onPlanetClick: (id) => setActivePlanet(id),
      onPlanetHover: (id) => setHoveredPlanet(id),
      onPlanetsProject: (projected) => setProjectedPlanets(projected),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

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

    // Subtle reveal animations for Bento & Polaroid cards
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

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { duration: 1.4 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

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

  const selectedPlanetConfig = PLANETS.find((p) => p.id === activePlanet) ?? null;

  // Fade hero copy smoothly as scroll detonates the Big Bang (0.0 -> 0.14)
  const heroOpacity = Math.max(0, 1 - scrollPct / 0.12);
  const heroScale = 1 + Math.min(0.18, scrollPct * 1.4);

  return (
    <div className={`relative min-h-screen bg-[#030305] text-[#F4F4F6] ${calmMode ? 'calm-mode' : ''}`}>
      <Preloader onComplete={handlePreloaderComplete} />

      {/* Fixed 3D Big Bang WebGL Stage */}
      <div ref={canvasHostRef} className="fixed inset-0 z-0 w-full h-full" aria-hidden="true" />

      {/* Subtle Film Grain */}
      <div className="fixed inset-0 z-10 film-grain opacity-60" aria-hidden="true" />

      {/* Projected 3D Planet HUD Labels (Section 03) */}
      <div className="fixed inset-0 z-[25] pointer-events-none overflow-hidden">
        {projectedPlanets.map((proj) => {
          if (!proj.visible) return null;
          const cfg = PLANETS.find((p) => p.id === proj.id);
          if (!cfg) return null;
          const isHovered = hoveredPlanet === cfg.id;

          const clampedX = Math.min(window.innerWidth - 90, Math.max(90, proj.x));
          const clampedY = Math.min(window.innerHeight - 140, Math.max(120, proj.y));

          return (
            <button
              key={cfg.id}
              onClick={() => setActivePlanet(cfg.id)}
              onMouseEnter={() => setHoveredPlanet(cfg.id)}
              onMouseLeave={() => setHoveredPlanet(null)}
              style={{
                transform: `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -135%) scale(${Math.min(1, proj.scale)})`,
              }}
              className={`pointer-events-auto absolute top-0 left-0 group flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 transition-all duration-200 cursor-pointer ${
                isHovered ? 'obsidian-glass scale-105 border-white/40' : 'bg-black/45 backdrop-blur-md border border-white/15'
              }`}
            >
              <span className="font-mono-hud text-[9px] tracking-[0.22em]" style={{ color: cfg.color }}>
                {cfg.index} · CLICK TO ENTER
              </span>
              <span className="font-sans-ui text-xs sm:text-sm font-bold tracking-wider text-white">
                {cfg.name}
              </span>
              <span className="text-[10px] text-[#A1A1AA] hidden sm:block">{cfg.subtitle}</span>
            </button>
          );
        })}
      </div>

      {/* Persistent Top Floating HUD Navbar */}
      <header
        className={`fixed top-4 inset-x-0 z-30 flex justify-center px-4 transition-all duration-700 ${
          preloaderDone ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        <nav className="obsidian-glass flex items-center gap-2 sm:gap-5 rounded-full px-3 sm:px-5 py-2">
          <button
            onClick={() => scrollToSection('hero')}
            className="flex items-center gap-2 font-mono-hud text-xs font-semibold tracking-widest text-white px-2 py-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
            {SITE_META.monogram}
          </button>

          <div className="hidden md:flex items-center gap-4 text-xs font-medium text-[#A1A1AA]">
            {[
              { label: 'Genesis', id: 'formation' },
              { label: 'Planets', id: 'planets' },
              { label: 'Impact', id: 'impact' },
              { label: 'Memories', id: 'memories' },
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
            className="font-mono-hud text-[10px] tracking-[0.16em] px-2.5 py-1 rounded-full border border-white/15 text-[#A1A1AA] hover:text-white hover:border-white/35 transition-colors cursor-pointer"
          >
            {calmMode ? 'CALM' : 'CINEMA'}
          </button>

          <button
            onClick={() => scrollToSection('contact')}
            className="rounded-full bg-[#F4F4F6] text-[#030305] px-3.5 py-1 text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
          >
            Contact
          </button>
        </nav>
      </header>

      {/* Right Edge Depth Meter */}
      <aside
        aria-hidden="true"
        className="fixed right-4 top-1/2 -translate-y-1/2 z-30 hidden lg:flex flex-col items-center gap-3"
      >
        <span className="font-mono-hud text-[9px] tracking-[0.2em] text-white/40 rotate-90 origin-center mb-4">
          {Math.round(scrollPct * 100)}%
        </span>
        <div className="h-32 w-[1px] bg-white/15 relative overflow-hidden">
          <div
            className="w-full bg-white transition-all duration-75"
            style={{ height: `${scrollPct * 100}%` }}
          />
        </div>
        <span className="font-mono-hud text-[9px] tracking-[0.18em] text-white/40">
          {Math.round(scrollPct * 500)}m
        </span>
      </aside>

      {/* MAIN SCROLL CONTENT */}
      <main className="relative z-20">
        {/* 01 · THE SINGULARITY HERO (0% -> 15% Scroll triggers Big Bang) */}
        <section id="hero" className="relative h-[165vh]">
          <div
            className="sticky top-0 flex h-screen flex-col items-center justify-between px-6 py-24 text-center pointer-events-none"
            style={{ opacity: heroOpacity, transform: `scale(${heroScale})` }}
          >
            <div className="font-mono-hud text-[10px] sm:text-xs tracking-[0.3em] text-[#71717A] uppercase">
              01 · SINGULARITY · POV 00
            </div>

            <div className="max-w-4xl space-y-4">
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

        {/* 02 · COSMIC FORMATION (Imagine -> Engineer -> Ship) */}
        <section id="formation" className="relative mx-auto max-w-6xl px-6">
          {STORY_BEATS.map((beat, idx) => {
            const alignClass =
              idx === 0 ? 'items-start text-left' : idx === 1 ? 'items-end text-right' : 'items-center text-center';

            return (
              <div
                key={beat.id}
                className={`flex min-h-[88vh] flex-col justify-center ${alignClass} pointer-events-none`}
              >
                <div className="max-w-lg obsidian-glass rounded-2xl p-6 sm:p-8 pointer-events-auto">
                  <div className="font-mono-hud text-[10px] tracking-[0.25em] text-[#71717A]">
                    {beat.eyebrow}
                  </div>
                  <h2 className="mt-2 font-serif-display italic text-5xl sm:text-7xl text-[#F4F4F6] leading-none">
                    {beat.word}
                  </h2>
                  <p className="mt-3 font-mono-hud text-xs tracking-[0.2em] text-sky-300/90">
                    {beat.sub}
                  </p>
                  <p className="mt-3 text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
                    {beat.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* 03 · THE PLANETARY SYSTEM (All 4 Orbiting Planets in One Wide View) */}
        <section id="planets" className="relative min-h-[125vh] flex flex-col justify-between px-6 py-24 pointer-events-none">
          <div className="mx-auto max-w-2xl text-center">
            <div className="font-mono-hud text-[10px] tracking-[0.28em] text-[#71717A]">
              03 · PLANETARY NAVIGATION
            </div>
            <h2 className="mt-2 font-sans-ui text-3xl sm:text-5xl font-bold tracking-tight text-white">
              Worlds Born From the Blast
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#A1A1AA]">
              Click any orbiting planet to inspect in depth — or keep scrolling past them toward Contact.
            </p>
          </div>

          {/* Mobile & Keyboard Quick Orbit Dock */}
          <div className="mx-auto flex flex-wrap justify-center gap-2.5 pointer-events-auto">
            {PLANETS.map((planet) => (
              <button
                key={planet.id}
                onClick={() => setActivePlanet(planet.id)}
                onMouseEnter={() => setHoveredPlanet(planet.id)}
                onMouseLeave={() => setHoveredPlanet(null)}
                className="obsidian-glass flex items-center gap-2 rounded-full px-4 py-2 text-xs hover:border-white/40 transition-all cursor-pointer"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: planet.color, boxShadow: `0 0 10px ${planet.color}` }}
                />
                <span className="font-semibold tracking-wide text-white">{planet.name}</span>
                <span className="hidden sm:inline text-[#71717A]">· {planet.subtitle}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 04 · THE IMPACT BENTO (Proof at a Glance) */}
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
              Production systems, Scopus R&amp;D &amp; full-spectrum craft.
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

        {/* 05 · ZERO-G MEMORIES (Polaroid Strip: Companies + Judge & Workshops) */}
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
              Teams shipped with, hackathons won, and recent invitations to judge &amp; lead workshops.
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

        {/* 06 · THE BIG CRUNCH (Interactive Gravitational Collapse) */}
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

        {/* 07 · CONTACT US (Clean Contrast Finale) */}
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
                <button
                  onClick={() => scrollToSection('planets')}
                  className="hover:text-black cursor-pointer"
                >
                  PLANETS (PHASE 2) ↑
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

      {/* Planet Phase-2 Preview Drawer */}
      <PlanetDrawer planet={selectedPlanetConfig} onClose={() => setActivePlanet(null)} />
    </div>
  );
}
