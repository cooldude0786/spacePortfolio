import { useEffect, useRef, useState } from 'react';
import { SITE_META } from '../data/portfolio';

interface PreloaderProps {
  onComplete: () => void;
}

export function Preloader({ onComplete }: PreloaderProps) {
  const [percent, setPercent] = useState(0);
  const [shutterOpen, setShutterOpen] = useState(false);
  const [done, setDone] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let cancelled = false;
    let timerId = 0;
    let current = 0;

    const tick = () => {
      if (cancelled) return;
      current = Math.min(99, current + Math.max(2, Math.ceil((100 - current) * 0.16)));
      setPercent(current);

      if (current < 99) {
        timerId = window.setTimeout(tick, 32);
      } else {
        // Dramatic 420ms pause at 99% for the dev-slang punchline
        timerId = window.setTimeout(() => {
          if (cancelled) return;
          setPercent(100);
          setShutterOpen(true);
          timerId = window.setTimeout(() => {
            if (cancelled) return;
            setDone(true);
            onCompleteRef.current();
          }, 850);
        }, 420);
      }
    };

    timerId = window.setTimeout(tick, 90);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, []);

  if (done) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden">
      {/* Top & bottom cinema shutters */}
      <div
        className={`absolute inset-x-0 top-0 h-1/2 bg-[#030305] border-b border-white/10 ${
          shutterOpen ? 'shutter-top-exit' : ''
        }`}
      />
      <div
        className={`absolute inset-x-0 bottom-0 h-1/2 bg-[#030305] border-t border-white/10 ${
          shutterOpen ? 'shutter-bottom-exit' : ''
        }`}
      />

      {/* Centered Singularity dot + terminal readout */}
      <div
        className={`relative z-10 flex h-full flex-col items-center justify-center gap-6 px-6 transition-opacity duration-300 ${
          shutterOpen ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="relative flex items-center justify-center">
          <div className="h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_24px_6px_rgba(255,255,255,0.85)] animate-pulse" />
          <div className="absolute h-10 w-10 rounded-full border border-white/15 animate-ping" />
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <p className="font-mono-hud text-xs sm:text-sm tracking-[0.22em] text-[#F4F4F6]/90">
            {SITE_META.preloaderText}{' '}
            <span className="text-white font-medium">{percent}%</span>
            <span className="inline-block w-2 h-3.5 ml-1 bg-white/80 align-middle animate-pulse" />
          </p>

          <div className="w-56 h-[1px] bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-white/30 via-white to-white/40 transition-all duration-150"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
